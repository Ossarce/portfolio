from django.db.models import Q
from rest_framework.exceptions import APIException, ValidationError

from content import admin_serializers as s, models as m

from .audit import FILES, locked_order, save_order, snapshot
from .models import Change

TARGETS = {
    "project": (m.Project, s.ProjectSerializer),
    "image": (m.ProjectImage, s.ProjectImageSerializer),
    "section": (m.Section, s.SectionSerializer),
    "decision": (m.Decision, s.DecisionSerializer),
    "result": (m.Result, s.ResultSerializer),
    "experience": (m.Experience, s.ExperienceSerializer),
    "profile": (m.Profile, s.ProfileSerializer),
}
TEXT_CREATIONS = {"section", "decision", "result", "experience"}


class UndoConflict(APIException):
    status_code = 409
    default_detail = "Ya no se puede revertir este cambio. Recarga y revisa los pendientes."


def target_id(change):
    return change.object_id if change.object_id is not None else change.project_id if change.kind == "project" else None


def undoable(change):
    if change.publish_id is not None or change.reverted_at is not None or change.kind not in TARGETS:
        return False
    if change.action == Change.Action.REORDERED:
        return "order" in change.fields and change.kind != "profile"
    if change.action == Change.Action.CREATED:
        return change.kind in TEXT_CREATIONS and change.object_id is not None
    return change.action == Change.Action.UPDATED and bool(change.fields) and target_id(change) is not None and not (FILES & change.fields.keys())


def undo(change, request):
    if not undoable(change):
        raise UndoConflict()
    model, serializer_class = TARGETS[change.kind]
    newer = Change.objects.filter(pk__gt=change.pk, kind=change.kind, reverted_at__isnull=True)
    queryset = model.objects.all()
    if change.kind in {"image", "section", "decision", "result"}:
        queryset = queryset.filter(project_id=change.project_id)
    if change.action == Change.Action.REORDERED:
        current = locked_order(queryset)
        before, after = ([row["id"] for row in order] for order in change.fields["order"])
        if [item.pk for item in current] != after or newer.filter(action=Change.Action.REORDERED, project_id=change.project_id).exists():
            raise UndoConflict("La lista cambió después. Revierte primero el orden más reciente.")
        items = {item.pk: item for item in current}
        save_order(model, [items[pk] for pk in before])
        return

    pk = target_id(change)
    instance = queryset.select_for_update().filter(pk=pk).first()
    same_target = Q(object_id=pk)
    if change.kind == "project":
        same_target |= Q(object_id__isnull=True, project_id=pk)
    # Un cambio de archivo no toca los textos y no se puede revertir: si bloqueara, no habría salida.
    blocking = [other for other in newer.filter(same_target) if not (other.fields and other.fields.keys() <= FILES)]
    if instance is None or blocking:
        raise UndoConflict("El elemento se editó después o ya no existe. Revierte primero la edición más reciente.")

    context = {"request": request}
    current = snapshot(serializer_class(instance, context=context).data)
    if any(current.get(key) != after for key, (_, after) in change.fields.items()):
        raise UndoConflict("El contenido actual no coincide con el cambio registrado.")
    if change.action == Change.Action.CREATED:
        if newer.filter(action=Change.Action.REORDERED, project_id=change.project_id).exists():
            raise UndoConflict("La lista cambió después. Revierte primero el cambio de orden.")
        instance.delete()
        return

    previous = {key: before for key, (before, _) in change.fields.items()}
    serializer = serializer_class(instance, data=previous, partial=True, context=context)
    try:
        serializer.is_valid(raise_exception=True)
    except ValidationError as error:
        raise UndoConflict("Los valores anteriores ya no son válidos con los datos actuales.") from error
    restored = snapshot(serializer_class(serializer.save(), context=context).data)
    if any(restored.get(key) != value for key, value in previous.items()):
        raise UndoConflict("No se pudieron restaurar los valores anteriores.")
