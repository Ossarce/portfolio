import importlib
import io

import pytest
from django.apps import apps
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

from content.models import Project, ProjectImage

pytestmark = pytest.mark.django_db

migration = importlib.import_module("content.migrations.0003_galeria_inicial")


@pytest.fixture(autouse=True)
def media(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path


def test_agrega_la_galeria_a_proyectos_sin_imagenes():
    Project.objects.create(slug="puqis", title="Puqis", summary="x")

    migration.add_gallery(apps, None)

    assert Project.objects.get(slug="puqis").images.count() == 4


def test_no_toca_proyectos_que_ya_tienen_galeria():
    project = Project.objects.create(slug="curvia", title="Curvia", summary="x")
    buffer = io.BytesIO()
    Image.new("RGB", (3, 2)).save(buffer, "WEBP")
    ProjectImage.objects.create(project=project, alt="Propia", image=SimpleUploadedFile("propia.webp", buffer.getvalue()))

    migration.add_gallery(apps, None)

    assert list(project.images.values_list("alt", flat=True)) == ["Propia"]
