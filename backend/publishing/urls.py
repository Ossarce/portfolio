from django.urls import path

from .views import PublishView

urlpatterns = [path("", PublishView.as_view(), name="publish")]
