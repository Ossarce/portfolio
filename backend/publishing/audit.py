from .models import Change

# Campos que no cambian lo que se ve en el sitio, o que se registran como reordenamiento.
IGNORED = {"id", "project", "order", "updated_at", "image_count", "url", "width", "height"}
FILES = {"cover", "image"}


def snapshot(data):
    return {key: value for key, value in data.items() if key not in IGNORED}


def diff(before, after):
    return {key: [before.get(key), after.get(key)] for key in after if before.get(key) != after.get(key)}


def filled(data):
    return {key: [None, value] for key, value in data.items() if value not in ("", None, [])}


def order_snapshot(items):
    return [{"id": item.pk, "label": str(item)[:200]} for item in items]


def locked_order(queryset):
    # Adquiere los bloqueos en el mismo orden aunque la lista visual cambie.
    ids = list(queryset.order_by("pk").select_for_update().values_list("pk", flat=True))
    return list(queryset.filter(pk__in=ids).order_by(*queryset.model._meta.ordering, "pk"))


def save_order(model, items):
    for position, item in enumerate(items):
        item.order = position
    model.objects.bulk_update(items, ["order"])


def record(request, action, kind, label, project=None, fields=None, *, object_id=None):
    Change.objects.create(
        user=request.user,
        action=action,
        kind=kind,
        label=str(label)[:200],
        project_id=project.id if project else None,
        project_title=project.title if project else "",
        object_id=object_id,
        fields={key: [bool(a), bool(b)] if key in FILES else [a, b] for key, (a, b) in (fields or {}).items()},
    )
