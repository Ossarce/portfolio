from django.db import models


class Profile(models.Model):
    name = models.CharField("nombre", max_length=80)
    role = models.CharField("rol", max_length=80)
    headline = models.CharField("titular", max_length=160)
    intro = models.TextField("bajada")
    about = models.TextField("sobre mí", blank=True)
    location = models.CharField("ubicación", max_length=80, blank=True)
    email = models.EmailField("correo de contacto", blank=True)
    github_url = models.URLField("GitHub", blank=True)
    linkedin_url = models.URLField("LinkedIn", blank=True)
    open_to_freelance = models.BooleanField("disponible para freelance", default=True)

    class Meta:
        verbose_name = "perfil"
        constraints = [
            models.CheckConstraint(condition=models.Q(id=1), name="profile_singleton"),
        ]

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Technology(models.Model):
    name = models.CharField("nombre", max_length=60, unique=True)

    class Meta:
        verbose_name = "tecnología"
        verbose_name_plural = "tecnologías"
        ordering = ["name"]

    def __str__(self):
        return self.name


class Project(models.Model):
    class Kind(models.TextChoices):
        PROJECT = "project", "Proyecto"
        CASE_STUDY = "case_study", "Caso de estudio"

    slug = models.SlugField(unique=True)
    title = models.CharField("título", max_length=120)
    kind = models.CharField("tipo", max_length=20, choices=Kind.choices, default=Kind.PROJECT)
    summary = models.CharField("resumen corto", max_length=200)
    intro = models.TextField("introducción", blank=True)
    highlights = models.JSONField("puntos destacados", default=list, blank=True)
    technologies = models.ManyToManyField(Technology, blank=True, related_name="projects")
    repo_url = models.URLField("repositorio", blank=True)
    live_url = models.URLField("sitio en vivo", blank=True)
    cover = models.ImageField("portada", upload_to="projects/", blank=True)
    cover_alt = models.CharField("texto alternativo de la portada", max_length=200, blank=True)
    order = models.PositiveIntegerField("orden", default=0)
    published = models.BooleanField("publicado", default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "proyecto"
        ordering = ["order", "id"]

    def __str__(self):
        return self.title


class ProjectImage(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField("imagen", upload_to="projects/gallery/", width_field="width", height_field="height")
    width = models.PositiveIntegerField(editable=False, null=True)
    height = models.PositiveIntegerField(editable=False, null=True)
    alt = models.CharField("texto alternativo", max_length=200)
    caption = models.CharField("leyenda", max_length=200, blank=True)
    order = models.PositiveIntegerField("orden", default=0)

    class Meta:
        verbose_name = "imagen"
        verbose_name_plural = "imágenes"
        ordering = ["order", "id"]

    def __str__(self):
        return self.alt


class Section(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="sections")
    title = models.CharField("título", max_length=120)
    body = models.TextField("contenido")
    order = models.PositiveIntegerField("orden", default=0)

    class Meta:
        verbose_name = "sección"
        verbose_name_plural = "secciones"
        ordering = ["order", "id"]

    def __str__(self):
        return self.title


class Decision(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="decisions")
    title = models.CharField("título", max_length=160)
    rationale = models.CharField("por qué", max_length=300)
    order = models.PositiveIntegerField("orden", default=0)

    class Meta:
        verbose_name = "decisión"
        verbose_name_plural = "decisiones"
        ordering = ["order", "id"]

    def __str__(self):
        return self.title


class DecisionOption(models.Model):
    decision = models.ForeignKey(Decision, on_delete=models.CASCADE, related_name="options")
    label = models.CharField("opción", max_length=120)
    points = models.JSONField("puntos", default=list, blank=True)
    chosen = models.BooleanField("elegida", default=False)
    order = models.PositiveIntegerField("orden", default=0)

    class Meta:
        verbose_name = "opción"
        verbose_name_plural = "opciones"
        ordering = ["order", "id"]

    def __str__(self):
        return self.label


class Result(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="results")
    label = models.CharField("métrica", max_length=160)
    # Vacío se muestra como "por confirmar": no se publica una cifra sin respaldo.
    value = models.CharField("valor", max_length=80, blank=True)
    order = models.PositiveIntegerField("orden", default=0)

    class Meta:
        verbose_name = "resultado"
        ordering = ["order", "id"]

    def __str__(self):
        return self.label


class Experience(models.Model):
    company = models.CharField("empresa", max_length=120)
    role = models.CharField("cargo", max_length=120)
    location = models.CharField("ubicación", max_length=80, blank=True)
    start = models.DateField("inicio")
    end = models.DateField("término", null=True, blank=True)
    summary = models.TextField("resumen", blank=True)
    order = models.PositiveIntegerField("orden", default=0)

    class Meta:
        verbose_name = "experiencia"
        ordering = ["order", "-start"]

    def __str__(self):
        return f"{self.role} · {self.company}"
