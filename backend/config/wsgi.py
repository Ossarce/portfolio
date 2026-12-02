from django.core.wsgi import get_wsgi_application

from config import env

env.load("config.settings.prod")

application = get_wsgi_application()
