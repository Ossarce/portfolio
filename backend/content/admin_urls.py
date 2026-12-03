from django.urls import path
from rest_framework.routers import SimpleRouter

from . import admin_views as views

router = SimpleRouter()
router.register("projects", views.ProjectViewSet)
router.register("images", views.ProjectImageViewSet)
router.register("sections", views.SectionViewSet)
router.register("decisions", views.DecisionViewSet)
router.register("results", views.ResultViewSet)
router.register("experience", views.ExperienceViewSet)
router.register("technologies", views.TechnologyViewSet)

urlpatterns = [path("profile/", views.ProfileView.as_view(), name="admin-profile"), *router.urls]
