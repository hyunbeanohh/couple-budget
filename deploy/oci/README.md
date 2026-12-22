# 똔똔 가계부: Vercel에서 OCI로 옮기기

로그인과 데이터는 Supabase에 있고 이 서버는 화면만 내보낸다. 그래서 Vercel과 같은 Supabase 값으로 빌드하면 데이터를 옮기지 않고 서버만 바꿀 수 있다. 두 주소를 동시에 써도 같은 가계부가 보인다.

## 옮기는 순서

1. 아래 안내대로 서버를 준비하고, 프로젝트 루트의 `.env`에 Vercel과 같은 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`를 넣는다. 이 파일은 저장소에 올리지 않는다.
2. Compose로 실행하고 SSH 터널로 로그인과 기록을 확인한다.
3. HTTPS 주소를 연결한다. 휴대폰에서 로그인하려면 HTTPS가 필요하다. 이때만 80, 443번 포트를 연다. 카카오 로그인을 쓰면 Supabase의 Redirect URLs에 새 주소를 추가한다.
4. 두 사람 모두 새 주소에서 확인한 뒤 Vercel 프로젝트를 멈춘다. 새 주소에서는 다시 로그인해야 하고, 옛 주소에서 저장 대기 중인 변경이 없어야 한다.

## 서버와 주소

1. OCI 홈 리전에서 남은 무료 한도와 예상 요금을 확인한다. 우선 후보는 Ubuntu 24.04 LTS ARM64, VM.Standard.A1.Flex 1 OCPU, 메모리 6GB, 부트 볼륨 50GB다. 용량이 없거나 과금 가능성이 있으면 유료 사양으로 자동 전환하지 않는다.
2. 인터넷 게이트웨이로 연결되는 공용 서브넷을 사용한다. 새 VM은 임시 공인 IP 없이 만들고, 같은 리전의 예약 공인 IPv4를 기본 VNIC의 주 사설 IPv4에 연결한다. SSH 공개 키만 등록한다. 보안 목록과 NSG의 허용 규칙은 합쳐지므로 기본 전체 허용 규칙을 확인하고, SSH는 관리자 주소에서만 허용한다. 3000번과 DB 포트는 열지 않는다.
3. 서버에서 외부로 나가는 IPv4가 예약 IP와 같은지 확인한다. 프록시나 NAT 게이트웨이를 경유하면 다를 수 있다. 브라우저가 증권사에 직접 요청하면 서버 IP가 아닌 사용자 기기의 IP가 사용된다. 금융 연동은 별도 작업이다.
4. 무료 VM은 유휴 상태로 회수될 수 있다. 데이터는 Supabase에 있으므로 회수돼도 기록은 남는다. VM 교체 시 예약 IP 자체는 삭제하지 않고 같은 리전의 새 VM에 다시 연결한다.

## 실행과 확인

서버에 최신 Docker Engine(28 이상)과 Compose v2 이상을 준비한다. 승인받은 소스와 배포 설정만 옮기고 프로젝트 루트에서 실행한다. Windows의 `.next`나 `node_modules`를 복사하지 않는다.

```sh
docker compose --env-file .env -f deploy/oci/compose.yaml config -q
docker compose --env-file .env -f deploy/oci/compose.yaml up -d --build --wait
docker compose --env-file .env -f deploy/oci/compose.yaml ps
curl -fsS -o /dev/null http://127.0.0.1:3000/
```

관리자 PC에서 아래 주소를 실제 예약 IP로 바꿔 SSH 터널을 열고 `http://127.0.0.1:13000`으로 확인한다. 최초 연결 전 호스트 키 지문을 별도 경로로 확인한다.

```sh
ssh -N -L 127.0.0.1:13000:127.0.0.1:3000 ubuntu@RESERVED_IP
```

중지: `docker compose --env-file .env -f deploy/oci/compose.yaml down`. 이 명령은 OCI 서버나 IP를 삭제하지 않는다. 기존 버전으로 복구할 때는 검증한 이전 소스와 설정으로 다시 빌드한다.

SSH 개인 키, 실제 IP, 인증 값, 내보낸 가계부 파일은 저장소에 넣지 않는다.
