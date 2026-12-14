"""Delivery of magic links. Development prints a notice without the link; tests capture messages.

Configure a real provider (SMTP or an email API) in production by replacing `send_magic_link`.
Credentials come from the environment, never from the repository.
"""

import logging

log = logging.getLogger("lml.mailer")
outbox: list[dict[str, str]] = []  # used by tests


def send_magic_link(email: str, link: str) -> None:
    outbox.append({"to": email, "link": link})
    log.info("Magic link created (delivery not configured in development)")
