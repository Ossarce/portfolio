import json
import urllib.error
import urllib.request

from django.conf import settings


class PublishError(Exception):
    pass


def is_configured():
    return bool(settings.GITHUB_TOKEN and settings.GITHUB_REPO)


def dispatch_publish():
    request = urllib.request.Request(
        f"https://api.github.com/repos/{settings.GITHUB_REPO}/dispatches",
        data=json.dumps({"event_type": "publish"}).encode(),
        method="POST",
        headers={
            "Authorization": f"Bearer {settings.GITHUB_TOKEN}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "portfolio-publish",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            if response.status != 204:
                raise PublishError(f"GitHub respondió {response.status}.")
    except urllib.error.HTTPError as error:
        raise PublishError(f"GitHub respondió {error.code}.") from error
    except urllib.error.URLError as error:
        raise PublishError("No se pudo conectar con GitHub.") from error
