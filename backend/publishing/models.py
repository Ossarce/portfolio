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


class Change(models.Model):
    class Action(models.TextChoices):
        CREATED = "created", "Creado"
        UPDATED = "updated", "Editado"
        DELETED = "deleted", "Borrado"
        REORDERED = "reordered", "Reordenado"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, verbose_name="usuario")
    created_at = models.DateTimeField("fecha", auto_now_add=True)
    action = models.CharField("acción", max_length=20, choices=Action.choices)
    kind = models.CharField("tipo", max_length=30)
    label = models.CharField("elemento", max_length=200)
    # Sin FK: el registro debe sobrevivir al borrado del proyecto.
    project_id = models.IntegerField(null=True, blank=True)
    project_title = models.CharField("proyecto", max_length=120, blank=True)
    object_id = models.PositiveBigIntegerField(null=True, blank=True)
    fields = models.JSONField("campos", default=dict, blank=True)
    publish = models.ForeignKey(
        PublishEvent, on_delete=models.SET_NULL, null=True, blank=True, related_name="changes", verbose_name="publicación"
    )
    reverted_at = models.DateTimeField(null=True, blank=True)
    reverted_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="reverted_changes")

    class Meta:
        verbose_name = "cambio"
        ordering = ["-created_at", "-id"]
