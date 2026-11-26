from celery import shared_task

from . import keys


@shared_task
def settle():
    """2 декабря, 00:05 — итоги взлома всем, кто сдавал фрагменты (quest.keys.settle). До этого дня
    ничего не делает; пропущенный запуск доберёт страница /party/ (quest.views.party)."""
    return keys.settle_all()
