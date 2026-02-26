FROM node:20-alpine

WORKDIR /app

# Copiar archivos de dependencias
COPY package.json package-lock.json* ./

# Instalar dependencias
RUN npm install

# Copiar el resto del proyecto
COPY . .

EXPOSE 3000

# Usar el puerto 3000 para Vite (configurado en vite.config)
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "3000"]
