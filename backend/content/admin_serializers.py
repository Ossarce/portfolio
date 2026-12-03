from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers

from .images import to_webp
from .models import Decision, DecisionOption, Experience, Profile, Project, ProjectImage, Result, Section, Technology


class WebpImageField(serializers.ImageField):
    def to_internal_value(self, data):
        upload = super().to_internal_value(data)
        try:
            return to_webp(upload)
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages)


class TechnologyNamesField(serializers.ListField):
    child = serializers.CharField(max_length=60)

    def to_representation(self, technologies):
        return [t.name for t in technologies.all()]


class ProjectSerializer(serializers.ModelSerializer):
    technologies = TechnologyNamesField(required=False)
    cover = WebpImageField(required=False, allow_null=True)
    image_count = serializers.IntegerField(source="images.count", read_only=True)

    class Meta:
        model = Project
        fields = [
            "id", "slug", "title", "kind", "summary", "intro", "highlights", "technologies",
            "repo_url", "live_url", "cover", "cover_alt", "order", "published", "updated_at", "image_count",
        ]
        read_only_fields = ["updated_at"]

    def validate_highlights(self, value):
        if not isinstance(value, list) or not all(isinstance(item, str) for item in value):
            raise serializers.ValidationError("Debe ser una lista de textos.")
        return [item.strip() for item in value if item.strip()]

    def save_technologies(self, project, names):
        if names is not None:
            project.technologies.set(Technology.objects.get_or_create(name=name.strip())[0] for name in names if name.strip())

    @transaction.atomic
    def create(self, validated_data):
        names = validated_data.pop("technologies", None)
        project = super().create(validated_data)
        self.save_technologies(project, names)
        return project

    @transaction.atomic
    def update(self, project, validated_data):
        names = validated_data.pop("technologies", None)
        if "cover" in validated_data and project.cover:
            project.cover.delete(save=False)
        project = super().update(project, validated_data)
        self.save_technologies(project, names)
        return project


class ProjectImageSerializer(serializers.ModelSerializer):
    image = WebpImageField(write_only=True)
    url = serializers.SerializerMethodField()

    class Meta:
        model = ProjectImage
        fields = ["id", "project", "image", "url", "width", "height", "alt", "caption", "order"]
        read_only_fields = ["width", "height"]

    def get_url(self, image):
        return image.image.url

    def get_fields(self):
        fields = super().get_fields()
        # La imagen se reemplaza borrando y subiendo otra: al editar solo cambian textos y orden.
        if self.instance is not None:
            fields["image"].required = False
            fields["project"].read_only = True
        return fields


class SectionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Section
        fields = ["id", "project", "title", "body", "order"]


class DecisionOptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = DecisionOption
        fields = ["label", "points", "chosen"]


class DecisionSerializer(serializers.ModelSerializer):
    options = DecisionOptionSerializer(many=True)

    class Meta:
        model = Decision
        fields = ["id", "project", "title", "rationale", "order", "options"]

    def validate_options(self, options):
        if len(options) < 2:
            raise serializers.ValidationError("Una decisión compara al menos dos opciones.")
        if sum(option.get("chosen", False) for option in options) != 1:
            raise serializers.ValidationError("Marca exactamente una opción como elegida.")
        return options

    def save_options(self, decision, options):
        decision.options.all().delete()
        for order, option in enumerate(options):
            DecisionOption.objects.create(decision=decision, order=order, **option)

    @transaction.atomic
    def create(self, validated_data):
        options = validated_data.pop("options")
        decision = super().create(validated_data)
        self.save_options(decision, options)
        return decision

    @transaction.atomic
    def update(self, decision, validated_data):
        options = validated_data.pop("options", None)
        decision = super().update(decision, validated_data)
        if options is not None:
            previous = list(decision.options.values_list("label", "points", "chosen"))
            incoming = [(option["label"], option.get("points", []), option.get("chosen", False)) for option in options]
            if previous != incoming:
                self.save_options(decision, options)
        return decision


class ResultSerializer(serializers.ModelSerializer):
    class Meta:
        model = Result
        fields = ["id", "project", "label", "value", "order"]


class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = Profile
        fields = [
            "name", "role", "headline", "intro", "about", "location", "email",
            "github_url", "linkedin_url", "open_to_freelance",
        ]


class ExperienceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Experience
        fields = ["id", "company", "role", "location", "start", "end", "summary", "order"]

    def validate(self, data):
        start = data.get("start", getattr(self.instance, "start", None))
        end = data.get("end", getattr(self.instance, "end", None))
        if start and end and end < start:
            raise serializers.ValidationError({"end": "El término no puede ser anterior al inicio."})
        return data


class TechnologySerializer(serializers.ModelSerializer):
    class Meta:
        model = Technology
        fields = ["id", "name"]
