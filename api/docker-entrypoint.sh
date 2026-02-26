#!/bin/bash
set -e

# Esperar a que MySQL esté listo
echo "Esperando a MySQL..."
until php artisan db:show 2>/dev/null; do
  echo "MySQL no está listo - esperando..."
  sleep 2
done

echo "Ejecutando migraciones..."
php artisan migrate --force

echo "Iniciando servidor Laravel..."
exec php artisan serve --host=0.0.0.0 --port=8000
