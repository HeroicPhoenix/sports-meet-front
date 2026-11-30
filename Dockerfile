# 构建上下文：sports-meet-front 仓库根目录
ARG NODE_IMAGE=crpi-v2fmzydhnzmlpzjc.cn-shanghai.personal.cr.aliyuncs.com/machenkai/node:24.14-alpine
ARG NGINX_IMAGE=crpi-v2fmzydhnzmlpzjc.cn-shanghai.personal.cr.aliyuncs.com/machenkai/nginx:1.28.2-alpine

FROM ${NODE_IMAGE} AS frontend-build
WORKDIR /app
COPY package*.json ./
RUN npm ci --registry=https://registry.npmmirror.com
COPY . .
RUN npm run build

# Nginx 官方入口脚本将 templates 中的环境变量替换为运行时配置。
FROM ${NGINX_IMAGE} AS frontend
ENV TZ=Asia/Shanghai \
    GATEWAY_UPSTREAM=http://sports-meet-server:8080 \
    CLIENT_MAX_BODY_SIZE=2m \
    ICP_FOOTER_VISIBLE=true \
    ICP_TEXT="" \
    ICP_URL=https://beian.miit.gov.cn/ \
    PSB_FOOTER_VISIBLE=true \
    PSB_TEXT="" \
    PSB_URL=https://beian.mps.gov.cn/#/query/webSearch \
    NGINX_ENVSUBST_FILTER="^(GATEWAY_UPSTREAM|CLIENT_MAX_BODY_SIZE)$"
RUN rm -rf /usr/share/nginx/html/*
COPY --from=frontend-build /app/dist /usr/share/nginx/html
COPY LICENSE NOTICE THIRD_PARTY_NOTICES.md /usr/share/licenses/sports-meet-front/
LABEL org.opencontainers.image.licenses="Apache-2.0"
COPY docker/default.conf.template /etc/nginx/templates/default.conf.template
COPY docker/40-runtime-config.sh /docker-entrypoint.d/40-runtime-config.sh
RUN chmod +x /docker-entrypoint.d/40-runtime-config.sh
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
