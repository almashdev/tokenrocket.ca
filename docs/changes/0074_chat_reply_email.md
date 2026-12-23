# 0074: a chat answer reaches a visitor who has left (REQ-035)

`app.chat_reply_email` queues the `chat_reply` email with a send key, so several quick answers send one email per ten minutes. Kit 0.49.0 calls it only when the visitor is off the page and left an email.

Test: db/tests/50_notification_matrix.sql.
