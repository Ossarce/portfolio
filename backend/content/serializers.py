from rest_framework import serializers

from .models import Decision, DecisionOption, Experience, Profile, Project, ProjectImage, Result, Section


class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = Profile
        fields = [
            "name", "role", "headline", "intro", "about", "location", "email",
            "github_url", "linkedin_url", "open_to_freelance",
        ]


class CoverMixin(serializers.Serializer):
    # Ruta relativa (/media/...): el sitio estático y la API comparten dominio en producción.
    cover = serializers.SerializerMethodField()

    def get_cover(self, project):
        return project.cover.url if project.cover else None


class ProjectImageSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = ProjectImage
        fields = ["url", "width", "height", "alt", "caption"]

    def get_url(self, image):
        return image.image.url


class ProjectListSerializer(CoverMixin, serializers.ModelSerializer):
    technologies = serializers.SlugRelatedField(many=True, read_only=True, slug_field="name")
    images = ProjectImageSerializer(many=True, read_only=True)

    class Meta:
        model = Project
        fields = ["slug", "title", "kind", "summary", "highlights", "technologies", "cover", "cover_alt", "images"]


class SectionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Section
        fields = ["title", "body"]


class DecisionOptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = DecisionOption
        fields = ["label", "points", "chosen"]


class DecisionSerializer(serializers.ModelSerializer):
    options = DecisionOptionSerializer(many=True, read_only=True)

    class Meta:
        model = Decision
        fields = ["title", "rationale", "options"]


class ResultSerializer(serializers.ModelSerializer):
    class Meta:
        model = Result
        fields = ["label", "value"]


class ProjectDetailSerializer(ProjectListSerializer):
    sections = SectionSerializer(many=True, read_only=True)
    decisions = DecisionSerializer(many=True, read_only=True)
    results = ResultSerializer(many=True, read_only=True)

    class Meta(ProjectListSerializer.Meta):
        fields = ProjectListSerializer.Meta.fields + [
            "intro", "repo_url", "live_url", "updated_at", "sections", "decisions", "results",
        ]


class ExperienceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Experience
        fields = ["company", "role", "location", "start", "end", "summary"]
