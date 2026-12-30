# Herramientas del despliegue en GitLab CI, con versiones y checksums fijos.
FROM hashicorp/terraform:1.17.3 AS terraform
FROM registry.k8s.io/kubectl:v1.36.4 AS kubectl

FROM docker:28-cli
RUN apk add --no-cache bash curl openssl
RUN curl -fsSLo /usr/local/bin/kind https://github.com/kubernetes-sigs/kind/releases/download/v0.33.0/kind-linux-amd64 \
 && echo "aee6151561422756b764a4ae28e7f44cda5af5a9eead3cc9985112b1de8d8e0d  /usr/local/bin/kind" | sha256sum -c - \
 && chmod +x /usr/local/bin/kind
RUN curl -fsSLo /tmp/helm.tgz https://get.helm.sh/helm-v4.3.3-linux-amd64.tar.gz \
 && echo "6cdf79e68da335e67f615c89c9ff090ff4733dbfef5ee8fd5f93ffbdd7460656  /tmp/helm.tgz" | sha256sum -c - \
 && tar -xzf /tmp/helm.tgz -C /usr/local/bin --strip-components=1 linux-amd64/helm \
 && rm /tmp/helm.tgz
COPY --from=terraform /bin/terraform /usr/local/bin/terraform
COPY --from=kubectl /bin/kubectl /usr/local/bin/kubectl
