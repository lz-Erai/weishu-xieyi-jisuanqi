#!/bin/sh
set -eu
cd /srv/tact-preview
echo '93130feea1fffc61f6a1e079ef70739203d33efefbc027e3f96dc0073cad4dc7  halo-2.28.1.jar' | sha256sum -c -
echo 'c7fb3be2b9150a09da52f3167042d0e21c58bd76b319bace5793218b3307964e  site.tar' | sha256sum -c -
if [ ! -e web ]; then
 mkdir unpack
 tar -xf site.tar -C unpack --no-same-owner
 test "$(find unpack/lobby-assets -type f | wc -l)" -eq 1031
 mv unpack web
fi
chmod 711 /srv/tact-preview
cp -r server web/
chmod -R a+rX web
if [ ! -d halo-data ]; then
 install -d -m 700 -o 65532 -g 65532 halo-data
fi
if ! docker container inspect tact-preview-halo >/dev/null 2>&1; then
 docker run -d --name tact-preview-halo --memory=448m --memory-swap=576m --cpus=0.75 --pids-limit=240 \
 --cap-drop ALL --security-opt=no-new-privileges --user 65532:65532 --workdir /preview \
 -p 127.0.0.1:18391:18391 -v "$PWD/halo-data:/preview" -v "$PWD/halo-2.28.1.jar:/halo.jar:ro" \
 --entrypoint java halohub/halo-pro:2.21.10 -XX:ActiveProcessorCount=2 -Xms48m -Xmx224m -Duser.home=/preview -jar /halo.jar \
 --server.port=18391 --halo.work-dir=/preview/data --halo.external-url=http://127.0.0.1:18390 \
 '--spring.r2dbc.url=r2dbc:h2:file:////preview/db/halo?MODE=MySQL' --spring.sql.init.platform=h2
elif [ "$(docker inspect -f '{{.State.Running}}' tact-preview-halo)" != true ]; then
 docker start tact-preview-halo
fi
if ! systemctl is-active --quiet tact-preview-web; then
 systemd-run --unit=tact-preview-web --collect --property=DynamicUser=yes --property=StateDirectory=tact-preview \
 --property=MemoryMax=144M --property=NoNewPrivileges=yes --property=PrivateTmp=yes --property=ProtectSystem=strict \
 --setenv=PYTHONPATH=/srv/tact-preview/lib --setenv=TACT_DATA=/var/lib/tact-preview \
 --setenv=TACT_PORT=18390 --setenv=HALO_PORT=18391 /usr/bin/python3 /srv/tact-preview/web/server/app.py
fi