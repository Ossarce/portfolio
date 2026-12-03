from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("publishing", "0002_cambios"),
    ]

    operations = [
        migrations.AddField(model_name="change", name="object_id", field=models.PositiveBigIntegerField(blank=True, null=True)),
        migrations.AddField(model_name="change", name="reverted_at", field=models.DateTimeField(blank=True, null=True)),
        migrations.AddField(
            model_name="change", name="reverted_by",
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL,
                                    related_name="reverted_changes", to=settings.AUTH_USER_MODEL),
        ),
    ]
