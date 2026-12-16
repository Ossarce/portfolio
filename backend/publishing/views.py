from datetime import timedelta

from django.db import IntegrityError, transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from . import github
from .models import Change, PublishEvent
from .undo import UndoConflict, undo, undoable

# DOM Cloud acepta 50 deploys por día; se deja margen para los deploys de código.
DAILY_LIMIT = 40


class ChangeSerializer(serializers.ModelSerializer):
    user = serializers.CharField(source="user.username", default=None)
    reverted_by = serializers.CharField(source="reverted_by.username", default=None)
    undoable = serializers.SerializerMethodField()

    def get_undoable(self, change):
        return undoable(change)

    class Meta:
        model = Change
        fields = ["id", "user", "created_at", "action", "kind", "label", "project_id", "project_title", "object_id",
                  "fields", "undoable", "reverted_at", "reverted_by"]


class PublishEventSerializer(serializers.ModelSerializer):
    user = serializers.CharField(source="user.username", default=None)
    changes = ChangeSerializer(many=True, read_only=True)

    class Meta:
        model = PublishEvent
        fields = ["id", "user", "created_at", "ok", "detail", "changes"]


class PublishView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        pending = pending_changes()
        if request.query_params.get("pending_only") == "1":
            return Response({"pending": pending.exists()})
        events = PublishEvent.objects.select_related("user").prefetch_related("changes__user")[:20]
        reverted = Change.objects.filter(reverted_at__isnull=False).select_related("user", "reverted_by").order_by("-reverted_at", "-pk")[:20]
        return Response({
            "configured": github.is_configured(),
            "pending": ChangeSerializer(pending.select_related("user"), many=True).data,
            "events": PublishEventSerializer(events, many=True).data,
            "reverted": ChangeSerializer(reverted, many=True).data,
        })

    @transaction.atomic
    def post(self, request):
        if not github.is_configured():
            return Response(
                {"detail": "Publicar no está configurado en este ambiente."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        retry = request.data.get("retry") if isinstance(request.data, dict) else None
        if retry is not None and not is_latest_sent(retry):
            return Response(
                {"detail": "Ya hay una publicación más reciente; el historial está actualizado."},
                status=status.HTTP_409_CONFLICT,
            )
        # Bloquea el mismo lote para otros envíos sin incluir ediciones guardadas durante el dispatch.
        pending_ids = list(
            pending_changes().order_by("pk").select_for_update().values_list("pk", flat=True)
        )
        if not pending_ids and retry is None:
            return Response(status=status.HTTP_204_NO_CONTENT)
        today = PublishEvent.objects.filter(ok=True, created_at__gte=timezone.now() - timedelta(days=1)).count()
        if today >= DAILY_LIMIT:
            return Response(
                {"detail": f"Ya se publicó {today} veces en las últimas 24 horas. Intenta más tarde."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )
        try:
            github.dispatch_publish()
        except github.PublishError as error:
            event = PublishEvent.objects.create(user=request.user, ok=False, detail=str(error))
            return Response(PublishEventSerializer(event).data, status=status.HTTP_502_BAD_GATEWAY)
        event = PublishEvent.objects.create(user=request.user, ok=True, detail="Reintento" if retry is not None else "")
        Change.objects.filter(pk__in=pending_ids).update(publish=event)
        return Response(PublishEventSerializer(event).data, status=status.HTTP_201_CREATED)


def is_latest_sent(event_id):
    if type(event_id) is not int:
        raise serializers.ValidationError({"retry": "Debe ser el id de una publicación."})
    # La fila se bloquea antes de buscar una más nueva: así dos reintentos simultáneos no envían dos veces.
    event = PublishEvent.objects.select_for_update(of=("self",)).filter(pk=event_id, ok=True).first()
    return event is not None and not PublishEvent.objects.filter(ok=True, pk__gt=event_id).exists()


def pending_changes():
    return Change.objects.filter(publish__isnull=True, reverted_at__isnull=True)


class UndoChangeView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request, pk):
        try:
            with transaction.atomic():
                change = get_object_or_404(Change.objects.select_for_update(), pk=pk)
                undo(change, request)
                change.reverted_at = timezone.now()
                change.reverted_by = request.user
                change.save(update_fields=["reverted_at", "reverted_by"])
        except IntegrityError as error:
            raise UndoConflict("Los valores anteriores entran en conflicto con los datos actuales.") from error
        return Response(status=status.HTTP_204_NO_CONTENT)
