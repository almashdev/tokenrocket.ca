# 0121 Holiday greetings are on (REQ-045)

- Clients who agreed to our emails get one greeting on each holiday, in words only. The next one is January 1, 2027.
- Nothing goes out while our mailing address in Settings is empty. An Admin stops all greetings with one switch.
- The Admin guide says that greetings are on (0122).
- Test: `db/tests/58_holiday_greetings.sql`.
- Rollback: an Admin unticks Send a greeting on each holiday.
