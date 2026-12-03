from django.contrib import admin

from .models import Decision, DecisionOption, Experience, Profile, Project, ProjectImage, Result, Section, Technology


class ProjectImageInline(admin.TabularInline):
    model = ProjectImage
    extra = 0


class SectionInline(admin.StackedInline):
    model = Section
    extra = 0


class DecisionInline(admin.StackedInline):
    model = Decision
    extra = 0
    show_change_link = True


class ResultInline(admin.TabularInline):
    model = Result
    extra = 0


class DecisionOptionInline(admin.StackedInline):
    model = DecisionOption
    extra = 0


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ["title", "kind", "order", "published"]
    list_editable = ["order", "published"]
    prepopulated_fields = {"slug": ["title"]}
    filter_horizontal = ["technologies"]
    inlines = [ProjectImageInline, SectionInline, DecisionInline, ResultInline]


@admin.register(Decision)
class DecisionAdmin(admin.ModelAdmin):
    list_display = ["title", "project"]
    inlines = [DecisionOptionInline]


admin.site.register([Profile, Technology, Experience])
