#!/usr/bin/env bash
set -o errexit

pip install -r requirements.txt
python manage.py collectstatic --no-input
python manage.py migrate --no-input

if [ "${DEMO_MODE:-False}" = "True" ] || [ "${DEMO_MODE:-false}" = "true" ]; then
  python manage.py seed_demo
fi
