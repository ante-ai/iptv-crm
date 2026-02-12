# IPTV CRM System

Kundenverwaltung für IPTV-Business mit automatischen Erinnerungen.

## Features

- 📊 Dashboard mit Statistiken
- 👥 Kundenverwaltung (Name, Gerät, WhatsApp, Email)
- 📅 Abo-Verwaltung mit Ablaufdatum
- 🔔 Automatische Erinnerungen 2 Tage vor Ablauf
- 📱 Übersicht wer läuft aus

## Schnellstart

1. **Repository klonen:**
```bash
git clone <repo-url>
cd iptv-crm
```

2. **Environment konfigurieren:**
```bash
cp .env.example .env
# .env bearbeiten falls nötig
```

3. **Starten:**
```bash
docker-compose up -d
```

4. **Zugriff:**
- App: `http://localhost:3000`
- API: `http://localhost:3001/api`

## Umgebungsvariablen

| Variable | Standard | Beschreibung |
|----------|----------|--------------|
| DB_PASSWORD | crmpass | Datenbank-Passwort |
| FRONTEND_PORT | 3000 | Port für die Web-Oberfläche |

## Tailscale Setup (für Zugriff von überall)

1. Tailscale auf der VM installieren:
```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
```

2. Mit Account verbinden (Link wird angezeigt)

3. App ist dann erreichbar unter:
```
http://<vm-name>:3000
```

## Backup

Datenbank-Backup:
```bash
docker exec iptv-crm-db pg_dump -U crmuser iptvcrm > backup.sql
```

## Technologien

- Frontend: React + Vite
- Backend: Node.js + Express
- Datenbank: PostgreSQL
- Container: Docker + Docker Compose
