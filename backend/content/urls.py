from django.urls import path

from . import views

urlpatterns = [
    path("profile/", views.ProfileView.as_view(), name="public-profile"),
    path("projects/", views.ProjectListView.as_view(), name="public-projects"),
    path("projects/<slug:slug>/", views.ProjectDetailView.as_view(), name="public-project"),
    path("experience/", views.ExperienceListView.as_view(), name="public-experience"),
]
