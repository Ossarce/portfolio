import pytest
from django.core.management import call_command

from content.models import Profile, Project

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def media(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path


def test_carga_perfil_y_proyectos_publicados():
    call_command("seed_content")

    assert Profile.objects.get().name == "Esteban"
    assert list(Project.objects.values_list("slug", flat=True)) == ["prediccion-de-fallas", "curvia", "apacheta", "puqis"]
    assert Project.objects.get(slug="curvia").cover
    assert Project.objects.get(slug="prediccion-de-fallas").decisions.count() == 2
    assert Project.objects.get(slug="puqis").images.count() == 4


def test_sin_reset_no_pisa_lo_editado():
    call_command("seed_content")
    Project.objects.filter(slug="curvia").update(title="Editado en el panel")

    call_command("seed_content")

    assert Project.objects.get(slug="curvia").title == "Editado en el panel"


def test_reset_restaura_el_seed_sin_duplicar():
    call_command("seed_content")
    Project.objects.filter(slug="curvia").update(title="Editado en el panel")

    call_command("seed_content", reset=True)

    curvia = Project.objects.get(slug="curvia")
    assert curvia.title == "Curvia"
    assert Project.objects.get(slug="prediccion-de-fallas").decisions.count() == 2


def test_reset_reemplaza_la_portada_sin_dejar_copias(tmp_path):
    call_command("seed_content")
    call_command("seed_content", reset=True)

    assert sorted(p.name for p in (tmp_path / "projects").glob("*.webp")) == ["apacheta.webp", "curvia.webp", "puqis.webp"]
    assert len(list((tmp_path / "projects" / "gallery").iterdir())) == 9
