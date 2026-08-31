# Liminal Gate Updater Dashboard

A Laravel web interface for managing the [Liminal Gate](https://github.com/anzensan/project-liminal-gate) server.

## Repository
Main Repository: [https://github.com/Anubarak/project-liminal-gate-updater](https://github.com/Anubarak/project-liminal-gate-updater)

## Features
- **Server Control**: Start, stop, and monitor the `project-liminal-gate.service`.
- **System Updates**: Trigger the server update script.
- **Save Editor**: Web-based editor for game state files.
- **Validation & Import**: Validate and apply edited save files directly to the server.

## Installation Guide

### 1. Clone the repository
```bash
git clone https://github.com/Anubarak/project-liminal-gate-updater.git
cd project-liminal-gate-updater
```

### 2. Install Dependencies
```bash
composer install
npm install
npm run build
```

### 3. Environment Setup
Create your `.env` file from the template:
```bash
cp .env.example .env
php artisan key:generate
```
Configure the following variables in `.env`:
- `LIMINAL_GATE_PATH`: Absolute path to the Liminal Gate app directory.
- `LIMINAL_GATE_USER`: The system user that should execute the scripts.

### 4. Sudo Permissions
The dashboard requires `sudo` privileges to manage systemd services and execute scripts as the `LIMINAL_GATE_USER`. To avoid "password required" or "terminal required" errors, configure `NOPASSWD` in your sudoers file.

Run `sudo visudo` and add the following lines (adjust paths and users as needed):

```text
# Allow web user to manage the service
www-data ALL=(ALL) NOPASSWD: /usr/bin/systemctl is-active project-liminal-gate.service
www-data ALL=(ALL) NOPASSWD: /usr/bin/systemctl status project-liminal-gate.service
www-data ALL=(ALL) NOPASSWD: /usr/bin/systemctl start project-liminal-gate.service
www-data ALL=(ALL) NOPASSWD: /usr/bin/systemctl stop project-liminal-gate.service

# Allow web user to run updates and Python scripts as the target user
www-data ALL=(liminal) NOPASSWD: /opt/liminal-gate/app/update.sh
www-data ALL=(liminal) NOPASSWD: /usr/bin/python3 -m liminal_gate.account_state *
```
*Note: Replace `www-data` with your web server's user and `liminal` with your `LIMINAL_GATE_USER`.*
