# Liminal Gate Updater Dashboard

A Laravel web interface for managing the [Liminal Gate](https://github.com/anzensan/project-liminal-gate) server.

## Repository
Main Repository: [https://github.com/anzensan/project-liminal-gate](https://github.com/anzensan/project-liminal-gate) all credits goes to them.
Thank you for making this possible.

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

### 4. System Permissions & Access Setup

The web dashboard (`www-data`) needs specific system permissions to control the systemd service, execute Python state commands, and access application data files owned by the target user (`LIMINAL_GATE_USER`).

#### A. File Ownership & Group Permissions
To allow PHP to read state files and create updated save files, assign group access to `www-data`:

```bash
# Set group ownership on the Liminal Gate app directory and user data
sudo chown -R liminal:www-data /opt/liminal-gate/app
sudo chmod 775 /opt/liminal-gate/app /opt/liminal-gate/app/user-data

# Set base file permissions (Owner: read/write, Group: read-only by default)
sudo chmod 640 /opt/liminal-gate/app/user-data/*.json

# Ensure newly created files in user-data automatically inherit group read access
sudo setfacl -d -m g:www-data:r /opt/liminal-gate/app/user-data
```
*Note: Replace `www-data` with your web server's user and `liminal` with your `LIMINAL_GATE_USER`.*

#### B. Sudoers Configuration
To avoid "password required" or "terminal required" errors when calling system management scripts from PHP, create a dedicated sudoers drop-in file:

```bash
sudo visudo -f /etc/sudoers.d/www-data-liminal-gate
```

Add the following rules:
```bash
# Allow web user to manage the project-liminal-gate service
www-data ALL=(ALL) NOPASSWD: /usr/bin/systemctl is-active project-liminal-gate.service
www-data ALL=(ALL) NOPASSWD: /usr/bin/systemctl status project-liminal-gate.service
www-data ALL=(ALL) NOPASSWD: /usr/bin/systemctl start project-liminal-gate.service
www-data ALL=(ALL) NOPASSWD: /usr/bin/systemctl stop project-liminal-gate.service

# Allow web user to run updates and Python state tasks as the target user
www-data ALL=(liminal) NOPASSWD: /opt/liminal-gate/app/update.sh
www-data ALL=(liminal) NOPASSWD: /usr/bin/python3 -m liminal_gate.account_state *
```
Lock down file permissions on the custom sudoers file:
```bash
sudo chmod 0440 /etc/sudoers.d/www-data-liminal-gate
```