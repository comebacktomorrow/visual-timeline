# The demo's generated camera (demo/docker-compose.yml): ffmpeg and a font
# for its burnt-in time. Alpine keeps only the latest build of a package in
# a release, so the packages are pinned to their version, not their build.
FROM alpine:3.22.6
RUN apk add --no-cache 'ffmpeg~6.1.2' 'font-dejavu~2.37'
COPY generate.sh /generate.sh
ENTRYPOINT ["/bin/sh", "/generate.sh"]
