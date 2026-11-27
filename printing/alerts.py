"""Неполадки принтеров — в телеграм-чат `printers`. Зовётся с каждым показанием агента и раз
в минуту задачей (молчание агента замечает сайт).

Тревога — только о неполадке, что держится HOLD: выдвинутая на минуту кассета или неотвеченный
опрос SNMP — не повод. «Снова в порядке» — сразу, но только если тревога была.
"""

from datetime import timedelta

from django.utils import timezone

from telegram.notify import PRINTERS, notify

from .models import LOW_TONER, OFFLINE_AFTER, Printer, PrintJob

HOLD = timedelta(minutes=5)

# Ключ → как сказать. В trouble() — по важности: молчание агента, неполадка, тонер на исходе.
# Где неполадку назвал принтер, ключи совпадают с Printer.State.
TROUBLES = {
    "silent": "агент печати молчит — печать стоит",
    "offline": "принтер не отвечает",
    "jam": "замятие бумаги",
    "open": "открыта крышка",
    "no_paper": "нет бумаги",
    "no_toner": "нет тонера",
    "low_toner": "тонер заканчивается",
}


def trouble(printer, now=None):
    """Главная неполадка принтера сейчас или пустая строка."""
    if (now or timezone.now()) - printer.seen_at > OFFLINE_AFTER:
        return "silent"
    if printer.state in TROUBLES:
        return printer.state
    if printer.toner_percent is not None and printer.toner_percent < LOW_TONER:
        return "low_toner"
    return ""


def check(printer):
    """Написать в чат, если неполадка, что держится, — не та, о которой сообщено; True — написали.
    Ни разу не отзывавшийся и выключенный в админке принтер — не тревога. Условный update:
    дважды об одном не напишем."""
    if not printer.active or printer.seen_at is None:
        return False
    now = timezone.now()
    found, was = trouble(printer, now), printer.alert
    if found != printer.trouble:
        # Молчание идёт с последней вести, а не с того, как его заметили через OFFLINE_AFTER.
        since = printer.seen_at if found == "silent" else now
        Printer.objects.filter(pk=printer.pk).update(trouble=found, trouble_since=since)
        printer.trouble, printer.trouble_since = found, since
    if found == was or (found and now - printer.trouble_since < HOLD):
        return False
    if not Printer.objects.filter(pk=printer.pk, alert=was).update(alert=found):
        return False
    printer.alert = found
    notify(PRINTERS, "telegram/printer.html", {
        "printer": printer, "trouble": TROUBLES.get(found, ""), "was": TROUBLES.get(was, ""),
        "waiting": printer.jobs.filter(status__in=PrintJob.ACTIVE).count(),
    })
    return True
