from pathlib import Path

from django.core.files import File
from django.db import migrations

SEED_DIR = Path(__file__).resolve().parent.parent / "seed"

# Copia fija: la migración debe cargar siempre lo mismo aunque seed/data.py cambie después.
GALLERY = {
    "curvia": [
        ("curvia-1.webp", "Calculadora de Curvia con el IMC para la edad de una niña según la norma MINSAL"),
        ("curvia-2.webp", "La misma calculadora con las curvas CDC 2000 y el IMC extendido para un caso de obesidad severa"),
    ],
    "apacheta": [
        ("apacheta-1.webp", "Portada de Apacheta: sectores de escalada documentados por quienes los escalan"),
        ("apacheta-2.webp", "Listado de sectores con filtros por tipo de escalada, acceso y región"),
        ("apacheta-3.webp", "Ficha del sector Piedra Rajada"),
    ],
    "puqis": [
        ("puqis-1.webp", "Pantalla Hoy: comidas del día y recordatorios ordenados por urgencia"),
        ("puqis-2.webp", "Carnet de Pucca con el último y el próximo control de cada cuidado"),
        ("puqis-3.webp", "Comida: saco actual, fecha estimada en que se acaba y últimos 7 días"),
        ("puqis-4.webp", "Historial y evolución del peso, en tema oscuro"),
    ],
}


def add_gallery(apps, schema_editor):
    Project = apps.get_model("content", "Project")
    ProjectImage = apps.get_model("content", "ProjectImage")
    for project in Project.objects.filter(slug__in=GALLERY, images__isnull=True):
        for order, (filename, alt) in enumerate(GALLERY[project.slug]):
            image = ProjectImage(project=project, alt=alt, order=order)
            with open(SEED_DIR / filename, "rb") as file:
                image.image.save(filename, File(file), save=True)


class Migration(migrations.Migration):
    dependencies = [("content", "0002_galeria")]

    operations = [migrations.RunPython(add_gallery, migrations.RunPython.noop)]
