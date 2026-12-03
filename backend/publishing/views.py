from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from . import github
from .models import PublishEvent

# DOM Cloud acepta 50 deploys por día; se deja margen para los deploys de código.
DAILY_LIMIT = 40


class PublishEventSerializer(serializers.ModelSerializer):
    user = serializers.CharField(source="user.username", default=None)

    class Meta:
        model = PublishEvent
        fields = ["id", "user", "created_at", "ok", "detail"]


class PublishView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        events = PublishEvent.objects.select_related("user")[:20]
        return Response({"configured": github.is_configured(), "events": PublishEventSerializer(events, many=True).data})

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
        return Response(PublishEventSerializer(event).data, status=status.HTTP_201_CREATED)
