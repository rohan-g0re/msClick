# msClick

<p align="center">
  <img src="docs/img/cover.jpg" alt="msClick cover" width="560">
</p>

**Keep every promise you made.**

msClick tracks your Outlook emails for the professional commitments you made - tiers them by urgency, Organizes them in Kanban Board, and can set reminder in MS Calendar and send one-click drafts through Outlook.


## Demo Video

▶ **[Watch on YouTube](https://youtu.be/R0LIiuEir-M)**


## Kanban Boards

![msClick board](docs/images/Kanban%20Board.png)

## What it does

- **Reads your Outlook emails** through **Microsoft Graph** and extracts every commitment with **OpenAI**.
- **Tiers them P0–P3** — *Overdue · Today*, *This Week*, *High Stakes*, *Backlog* — on a Kanban board you can drag.
- **Drafts the follow-up in your voice**, one click to send — or **add it to your calendar**.
- **Nudges you** with a proactive email before the next one slips.

## Kanban Cards
![Card detail](docs/images/Cards.png)

## How it’s built

Built end-to-end on the **Microsoft** stack.

| Microsoft service                | What it does here                                                              |
| -------------------------------- | ------------------------------------------------------------------------------ |
| **Microsoft Graph**        | Reads your sent Outlook mail, sends the follow-ups, and writes calendar events |
| **Microsoft Outlook**      | The mailbox msClick mines — and sends drafts + nudges from                    |
| **Microsoft 365 Calendar** | One-click reminders for every commitment                                       |
| **Microsoft Entra ID**     | App registration + delegated sign-in (personal & work/school accounts)         |
| **MSAL.js**                | Browser PKCE auth — issues the delegated Graph token, no client secret        |
| **Fluent UI**              | Microsoft’s design system, powering the Kanban board                          |
| **Microsoft Azure**        | Hosting & deployment                                                           |


