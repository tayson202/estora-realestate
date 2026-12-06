FROM node:22-alpine AS base
WORKDIR /app

COPY package.json ./
COPY packages/design-system/package.json ./packages/design-system/
COPY packages/shared-types/package.json ./packages/shared-types/
COPY apps/web/package.json ./apps/web/

RUN npm install

COPY packages ./packages
COPY apps/web ./apps/web

ARG NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}

RUN npm --workspace=apps/web run build

EXPOSE 3000

CMD ["npm", "--workspace=apps/web", "run", "start"]
