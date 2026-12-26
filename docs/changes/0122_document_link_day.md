# 0122: a failed document email keeps its link for a day (REQ-112)

Migration 0118 emptied a document email as soon as it failed. Self-healing sends an email that failed on a timeout again within
24 hours, so the signer could have got an empty email. Now a failed one keeps its link for a day and the minute job empties it after.
A sent or stopped one is empty at once, whoever stops it.

Guide: none, no screen changed.
What's new: none, no screen changed.
