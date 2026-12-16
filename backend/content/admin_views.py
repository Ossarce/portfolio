from django.db import transaction
from rest_framework import generics, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response

from publishing.audit import diff, filled, locked_order, order_snapshot, record, save_order, snapshot
from publishing.models import Change

from . import admin_serializers as s
from .models import Decision, Experience, Profile, Project, ProjectImage, Result, Section, Technology


class AdminMixin:
    permission_classes = [IsAdminUser]
    pagination_class = None


class ReorderMixin:
    @action(detail=False, methods=["post"])
    @transaction.atomic
    def reorder(self, request):
        ids = request.data.get("ids")
        if not isinstance(ids, list) or not ids or not all(type(i) is int for i in ids) or len(set(ids)) != len(ids):
            raise serializers.ValidationError({"ids": "Debe ser una lista de ids."})
        queryset = self.get_queryset().prefetch_related(None)
        first = queryset.filter(pk=ids[0]).first()
        if first is None:
            raise serializers.ValidationError({"ids": "Hay elementos que no existen."})
        project = getattr(first, "project", None)
        if project:
            queryset = queryset.filter(project=project)
        previous = locked_order(queryset)
        by_id = {item.pk: item for item in previous}
        if set(by_id) != set(ids):
            raise serializers.ValidationError({"ids": "Envía toda la lista de un mismo proyecto. Recarga si cambió."})
        if list(by_id) != ids:
            after = [by_id[item_id] for item_id in ids]
            save_order(queryset.model, after)
            record(request, Change.Action.REORDERED, self.audit_kind, "Orden", project, {"order": [order_snapshot(previous), order_snapshot(after)]})
        return Response(status=status.HTTP_204_NO_CONTENT)


class AuditMixin:
    audit_kind = ""

    def audit_label(self, item):
        return str(item)

    def audit_project(self, item):
        return getattr(item, "project", None)

    @transaction.atomic
    def perform_create(self, serializer):
        super().perform_create(serializer)
        item = serializer.instance
        fields = filled(snapshot(serializer.data))
        if self.audit_kind == "image":
            fields["image"] = [None, True]
        record(self.request, Change.Action.CREATED, self.audit_kind, self.audit_label(item), self.audit_project(item), fields, object_id=item.pk)

    @transaction.atomic
    def perform_update(self, serializer):
        item = serializer.instance
        if item.pk is not None:
            item = type(item).objects.select_for_update().get(pk=item.pk)
            serializer.instance = item
        if "project" in serializer.validated_data and item.project != serializer.validated_data["project"]:
            raise serializers.ValidationError({"project": "No se puede mover el elemento a otro proyecto."})
        before = snapshot(self.get_serializer(item).data)
        super().perform_update(serializer)
        item = serializer.instance
        changes = diff(before, snapshot(serializer.data))
        if self.audit_kind == "image" and "image" in serializer.validated_data:
            changes["image"] = [True, True]
        if changes:
            record(self.request, Change.Action.UPDATED, self.audit_kind, self.audit_label(item), self.audit_project(item), changes, object_id=item.pk)

    @transaction.atomic
    def perform_destroy(self, item):
        label, project, object_id = self.audit_label(item), self.audit_project(item), item.pk
        record(self.request, Change.Action.DELETED, self.audit_kind, label, project, object_id=object_id)
        super().perform_destroy(item)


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
    # Al reemplazar, el archivo anterior se conserva: el sitio publicado lo enlaza hasta la próxima compilación.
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
