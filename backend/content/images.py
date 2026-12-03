from io import BytesIO
from pathlib import Path

from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from PIL import Image, ImageOps, UnidentifiedImageError

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_WIDTH = 1440


def to_webp(upload, max_width=MAX_WIDTH):
    """Normaliza cualquier imagen subida a WebP de ancho acotado, sin EXIF (fotos de teléfono traen GPS)."""
    if upload.size > MAX_UPLOAD_BYTES:
        raise ValidationError("La imagen pesa más de 10 MB.")
    try:
        image = Image.open(upload)
        image = ImageOps.exif_transpose(image)
    except (UnidentifiedImageError, OSError):
        raise ValidationError("El archivo no es una imagen válida.")

    if image.mode not in ("RGB", "RGBA"):
        image = image.convert("RGBA" if "A" in image.getbands() else "RGB")
    if image.width > max_width:
        image.thumbnail((max_width, max_width * 10), Image.Resampling.LANCZOS)

    buffer = BytesIO()
    image.save(buffer, "WEBP", quality=80, method=6)
    return ContentFile(buffer.getvalue(), name=f"{Path(upload.name).stem}.webp")
