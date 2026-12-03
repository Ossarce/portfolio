from django.db.models import Prefetch
from django.shortcuts import get_object_or_404
from rest_framework import generics
from rest_framework.exceptions import NotFound
from rest_framework.permissions import AllowAny

from .models import Decision, Experience, Profile, Project
from .serializers import (
    ExperienceSerializer,
    ProfileSerializer,
    ProjectDetailSerializer,
    ProjectListSerializer,
)


class PublicMixin:
    permission_classes = [AllowAny]
    authentication_classes = []


class ProfileView(PublicMixin, generics.RetrieveAPIView):
    serializer_class = ProfileSerializer

    def get_object(self):
        profile = Profile.objects.first()
        if profile is None:
            raise NotFound()
        return profile


class ProjectListView(PublicMixin, generics.ListAPIView):
    serializer_class = ProjectListSerializer
    pagination_class = None

    def get_queryset(self):
        return Project.objects.filter(published=True).prefetch_related("technologies", "images")


class ProjectDetailView(PublicMixin, generics.RetrieveAPIView):
    serializer_class = ProjectDetailSerializer

    def get_object(self):
        queryset = Project.objects.filter(published=True).prefetch_related(
            "technologies",
            "images",
            "sections",
            "results",
            Prefetch("decisions", queryset=Decision.objects.prefetch_related("options")),
        )
        return get_object_or_404(queryset, slug=self.kwargs["slug"])


class ExperienceListView(PublicMixin, generics.ListAPIView):
    serializer_class = ExperienceSerializer
    pagination_class = None
    queryset = Experience.objects.all()
