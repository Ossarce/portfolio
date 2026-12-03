from django.conf import settings
from django.db import models


class PublishEvent(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, verbose_name="usuario")
    created_at = models.DateTimeField("fecha", auto_now_add=True)
    ok = models.BooleanField("enviada")
    detail = models.CharField("detalle", max_length=300, blank=True)

    class Meta:
        verbose_name = "publicación"
        verbose_name_plural = "publicaciones"
        ordering = ["-created_at"]
