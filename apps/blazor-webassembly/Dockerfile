FROM node:22-alpine AS styles
WORKDIR /src
COPY package.json package-lock.json tailwind.config.js ./
COPY scripts/ scripts/
RUN npm ci --ignore-scripts
COPY apps/blazor-webassembly/ apps/blazor-webassembly/
RUN npm run build:blazor-css

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY apps/blazor-webassembly/KettlebellSkoll.Blazor.csproj apps/blazor-webassembly/
RUN dotnet restore apps/blazor-webassembly/KettlebellSkoll.Blazor.csproj
COPY apps/blazor-webassembly/ apps/blazor-webassembly/
COPY --from=styles /src/apps/blazor-webassembly/wwwroot/css/daisyui.css apps/blazor-webassembly/wwwroot/css/daisyui.css
COPY --from=styles /src/apps/blazor-webassembly/wwwroot/vendor/onnxruntime/ apps/blazor-webassembly/wwwroot/vendor/onnxruntime/
RUN dotnet publish apps/blazor-webassembly/KettlebellSkoll.Blazor.csproj --configuration Release --no-restore --output /app/publish

FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime
COPY apps/blazor-webassembly/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/publish/wwwroot/ /usr/share/nginx/html/
EXPOSE 8080