from .models import Change

# Campos que no cambian lo que se ve en el sitio, o que se registran como reordenamiento.
IGNORED = {"id", "project", "order", "updated_at", "image_count", "url", "width", "height"}


def snapshot(data):
    return {key: value for key, value in data.items() if key not in IGNORED}


def diff(before, after):
    return {key: [before.get(key), after.get(key)] for key in after if before.get(key) != after.get(key)}


def filled(data):
    return {key: [None, value] for key, value in data.items() if value not in ("", None, [], False)}


def record(request, action, kind, label, project=None, fields=None):
    Change.objects.create(
        user=request.user,
        action=action,
        kind=kind,
        label=str(label)[:200],
        project_id=project.id if project else None,
        project_title=project.title if project else "",
        fields=fields or {},
    )
