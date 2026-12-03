from pathlib import Path

from django.core.files import File
from django.core.management.base import BaseCommand
from django.db import transaction

from content.models import Decision, DecisionOption, Profile, Project, ProjectImage, Result, Section, Technology
from content.seed.data import PROFILE, PROJECTS

SEED_DIR = Path(__file__).resolve().parents[2] / "seed"


class Command(BaseCommand):
    help = "Carga el contenido inicial. Sin --reset no toca lo que ya existe, para no pisar lo editado en el panel."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Sobrescribe el perfil y los proyectos del seed.")

    @transaction.atomic
    def handle(self, *args, reset=False, **options):
        if reset or not Profile.objects.exists():
            Profile(**PROFILE).save()

        for order, data in enumerate(PROJECTS, start=1):
            exists = Project.objects.filter(slug=data["slug"]).exists()
            if exists and not reset:
                continue
            self.load_project(data, order)
            self.stdout.write(f"{'Actualizado' if exists else 'Creado'}: {data['slug']}")

    def load_project(self, data, order):
        project, _ = Project.objects.update_or_create(
            slug=data["slug"],
            defaults={
                "title": data["title"],
                "kind": data.get("kind", Project.Kind.PROJECT),
                "summary": data["summary"],
                "intro": data.get("intro", ""),
                "highlights": data.get("highlights", []),
                "cover_alt": data.get("cover_alt", ""),
                "order": order,
                "published": True,
            },
        )
        project.technologies.set(
            Technology.objects.get_or_create(name=name)[0] for name in data.get("technologies", [])
        )

        if cover := data.get("cover"):
            project.cover.delete(save=False)
            with open(SEED_DIR / cover, "rb") as image:
                project.cover.save(cover, File(image), save=True)

        for old in project.images.all():
            old.image.delete(save=False)
        project.images.all().delete()
        for i, (filename, alt, caption) in enumerate(data.get("gallery", [])):
            image = ProjectImage(project=project, alt=alt, caption=caption, order=i)
            with open(SEED_DIR / filename, "rb") as file:
                image.image.save(filename, File(file), save=True)

        project.sections.all().delete()
        project.decisions.all().delete()
        project.results.all().delete()

        for i, (title, body) in enumerate(data.get("sections", [])):
            Section.objects.create(project=project, title=title, body=body, order=i)
        for i, decision_data in enumerate(data.get("decisions", [])):
            decision = Decision.objects.create(
                project=project, title=decision_data["title"], rationale=decision_data["rationale"], order=i
            )
            for j, (label, points, chosen) in enumerate(decision_data["options"]):
                DecisionOption.objects.create(decision=decision, label=label, points=points, chosen=chosen, order=j)
        for i, (label, value) in enumerate(data.get("results", [])):
            Result.objects.create(project=project, label=label, value=value, order=i)
