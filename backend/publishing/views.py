from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from . import github
from .models import Change, PublishEvent

# DOM Cloud acepta 50 deploys por día; se deja margen para los deploys de código.
DAILY_LIMIT = 40


class ChangeSerializer(serializers.ModelSerializer):
    user = serializers.CharField(source="user.username", default=None)

    class Meta:
        model = Change
        fields = ["id", "user", "created_at", "action", "kind", "label", "project_id", "project_title", "fields"]


class PublishEventSerializer(serializers.ModelSerializer):
    user = serializers.CharField(source="user.username", default=None)
    changes = ChangeSerializer(many=True, read_only=True)

    class Meta:
        model = PublishEvent
        fields = ["id", "user", "created_at", "ok", "detail", "changes"]


class PublishView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        events = PublishEvent.objects.select_related("user").prefetch_related("changes__user")[:20]
        pending = Change.objects.filter(publish__isnull=True).select_related("user")
        return Response({
            "configured": github.is_configured(),
            "pending": ChangeSerializer(pending, many=True).data,
            "events": PublishEventSerializer(events, many=True).data,
        })

    def post(self, request):
        if not github.is_configured():
            return Response(
                {"detail": "Publicar no está configurado en este ambiente."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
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
        event = PublishEvent.objects.create(user=request.user, ok=True)
        Change.objects.filter(publish__isnull=True).update(publish=event)
        return Response(PublishEventSerializer(event).data, status=status.HTTP_201_CREATED)
