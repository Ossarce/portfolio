from django.db import transaction
from rest_framework import generics, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response

from publishing.audit import diff, filled, record, snapshot
from publishing.models import Change

from . import admin_serializers as s
from .models import Decision, Experience, Profile, Project, ProjectImage, Result, Section, Technology


class AdminMixin:
    permission_classes = [IsAdminUser]
    pagination_class = None


class ReorderMixin:
    @action(detail=False, methods=["post"])
    def reorder(self, request):
        ids = request.data.get("ids")
        if not isinstance(ids, list) or not all(isinstance(i, int) for i in ids):
            raise serializers.ValidationError({"ids": "Debe ser una lista de ids."})
        items = {item.id: item for item in self.get_queryset().filter(id__in=ids)}
        if len(items) != len(ids):
            raise serializers.ValidationError({"ids": "Hay ids que no existen."})
        with transaction.atomic():
            for order, item_id in enumerate(ids):
                items[item_id].order = order
                items[item_id].save(update_fields=["order"])
        if items:
            project = getattr(next(iter(items.values())), "project", None)
            record(request, Change.Action.REORDERED, self.audit_kind, "Orden", project)
        return Response(status=status.HTTP_204_NO_CONTENT)


class AuditMixin:
    audit_kind = ""

    def audit_label(self, item):
        return str(item)

    def audit_project(self, item):
        return getattr(item, "project", None)

    def perform_create(self, serializer):
        super().perform_create(serializer)
        item = serializer.instance
        fields = filled(snapshot(serializer.data))
        record(self.request, Change.Action.CREATED, self.audit_kind, self.audit_label(item), self.audit_project(item), fields)

    def perform_update(self, serializer):
        before = snapshot(self.get_serializer(serializer.instance).data)
        super().perform_update(serializer)
        item = serializer.instance
        if changes := diff(before, snapshot(serializer.data)):
            record(self.request, Change.Action.UPDATED, self.audit_kind, self.audit_label(item), self.audit_project(item), changes)

    def perform_destroy(self, item):
        label, project = self.audit_label(item), self.audit_project(item)
        super().perform_destroy(item)
        record(self.request, Change.Action.DELETED, self.audit_kind, label, project)


class ByProjectMixin:
    def get_queryset(self):
        queryset = super().get_queryset()
        project = self.request.query_params.get("project")
        return queryset.filter(project_id=project) if project else queryset


class ProjectViewSet(AuditMixin, AdminMixin, ReorderMixin, viewsets.ModelViewSet):
    audit_kind = "project"
    serializer_class = s.ProjectSerializer
    queryset = Project.objects.prefetch_related("technologies", "images")

    def perform_destroy(self, project):
        for image in project.images.all():
            image.image.delete(save=False)
        if project.cover:
            project.cover.delete(save=False)
        super().perform_destroy(project)

    def audit_project(self, project):
        return project


class ProjectImageViewSet(AuditMixin, AdminMixin, ByProjectMixin, ReorderMixin, viewsets.ModelViewSet):
    audit_kind = "image"
    serializer_class = s.ProjectImageSerializer
    queryset = ProjectImage.objects.all()

    def perform_create(self, serializer):
        project = serializer.validated_data["project"]
        serializer.validated_data["order"] = project.images.count()
        super().perform_create(serializer)

    def perform_destroy(self, image):
        image.image.delete(save=False)
        super().perform_destroy(image)


class SectionViewSet(AuditMixin, AdminMixin, ByProjectMixin, ReorderMixin, viewsets.ModelViewSet):
    audit_kind = "section"
    serializer_class = s.SectionSerializer
    queryset = Section.objects.all()


class DecisionViewSet(AuditMixin, AdminMixin, ByProjectMixin, ReorderMixin, viewsets.ModelViewSet):
    audit_kind = "decision"
    serializer_class = s.DecisionSerializer
    queryset = Decision.objects.prefetch_related("options")


class ResultViewSet(AuditMixin, AdminMixin, ByProjectMixin, ReorderMixin, viewsets.ModelViewSet):
    audit_kind = "result"
    serializer_class = s.ResultSerializer
    queryset = Result.objects.all()


class ExperienceViewSet(AuditMixin, AdminMixin, ReorderMixin, viewsets.ModelViewSet):
    audit_kind = "experience"
    serializer_class = s.ExperienceSerializer
    queryset = Experience.objects.all()


class TechnologyViewSet(AdminMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = s.TechnologySerializer
    queryset = Technology.objects.all()


class ProfileView(AuditMixin, AdminMixin, generics.RetrieveUpdateAPIView):
    audit_kind = "profile"

    def audit_label(self, profile):
        return "Perfil"

    serializer_class = s.ProfileSerializer

    def get_object(self):
        return Profile.objects.first() or Profile(name="", role="", headline="", intro="")
