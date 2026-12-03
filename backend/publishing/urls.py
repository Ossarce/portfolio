from django.urls import path

from .views import PublishView, UndoChangeView

urlpatterns = [
    path("", PublishView.as_view(), name="publish"),
    path("changes/<int:pk>/undo/", UndoChangeView.as_view(), name="undo-change"),
]
