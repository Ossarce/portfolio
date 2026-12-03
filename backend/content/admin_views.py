from django.db import transaction
from rest_framework import generics, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response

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
        return Response(status=status.HTTP_204_NO_CONTENT)


class ByProjectMixin:
    def get_queryset(self):
        queryset = super().get_queryset()
        project = self.request.query_params.get("project")
        return queryset.filter(project_id=project) if project else queryset


class ProjectViewSet(AdminMixin, ReorderMixin, viewsets.ModelViewSet):
    serializer_class = s.ProjectSerializer
    queryset = Project.objects.prefetch_related("technologies", "images")

    def perform_destroy(self, project):
        for image in project.images.all():
            image.image.delete(save=False)
        if project.cover:
            project.cover.delete(save=False)
        project.delete()


class ProjectImageViewSet(AdminMixin, ByProjectMixin, ReorderMixin, viewsets.ModelViewSet):
    serializer_class = s.ProjectImageSerializer
    queryset = ProjectImage.objects.all()

    def perform_create(self, serializer):
        project = serializer.validated_data["project"]
        serializer.save(order=project.images.count())

    def perform_destroy(self, image):
        image.image.delete(save=False)
        image.delete()


class SectionViewSet(AdminMixin, ByProjectMixin, ReorderMixin, viewsets.ModelViewSet):
    serializer_class = s.SectionSerializer
    queryset = Section.objects.all()


class DecisionViewSet(AdminMixin, ByProjectMixin, ReorderMixin, viewsets.ModelViewSet):
    serializer_class = s.DecisionSerializer
    queryset = Decision.objects.prefetch_related("options")


class ResultViewSet(AdminMixin, ByProjectMixin, ReorderMixin, viewsets.ModelViewSet):
    serializer_class = s.ResultSerializer
    queryset = Result.objects.all()


class ExperienceViewSet(AdminMixin, ReorderMixin, viewsets.ModelViewSet):
    serializer_class = s.ExperienceSerializer
    queryset = Experience.objects.all()


class TechnologyViewSet(AdminMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = s.TechnologySerializer
    queryset = Technology.objects.all()


class ProfileView(AdminMixin, generics.RetrieveUpdateAPIView):
    serializer_class = s.ProfileSerializer

    def get_object(self):
        return Profile.objects.first() or Profile(name="", role="", headline="", intro="")
