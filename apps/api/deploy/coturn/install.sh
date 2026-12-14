#!/usr/bin/env bash
set -euo pipefail

if [ -z "${VM_PUBLIC_IP:-}" ] || [ -z "${TURN_STATIC_AUTH_SECRET:-}" ]; then
  echo "Usage: VM_PUBLIC_IP=<ip> TURN_STATIC_AUTH_SECRET=<secret> ./install.sh" >&2
  exit 1
fi

sudo apt-get update -y
sudo apt-get install -y coturn

sudo sed -i 's/#TURNSERVER_ENABLED=1/TURNSERVER_ENABLED=1/' /etc/default/coturn

sed \
  -e "s/REPLACE_WITH_VM_PUBLIC_IP/${VM_PUBLIC_IP}/g" \
  -e "s/REPLACE_WITH_TURN_STATIC_AUTH_SECRET/${TURN_STATIC_AUTH_SECRET}/g" \
  "$(dirname "$0")/turnserver.conf.example" | sudo tee /etc/turnserver.conf > /dev/null

sudo iptables -I INPUT -p udp --dport 3478 -j ACCEPT
sudo iptables -I INPUT -p tcp --dport 3478 -j ACCEPT
sudo iptables -I INPUT -p udp --dport 49160:49200 -j ACCEPT
sudo iptables -I INPUT -p tcp --dport 49160:49200 -j ACCEPT
sudo netfilter-persistent save 2>/dev/null || true

sudo systemctl enable coturn
sudo systemctl restart coturn

echo "coturn installed and running. Verify with: sudo systemctl status coturn"
echo "Remember to also open UDP+TCP 3478 and UDP+TCP 49160-49200 in the Oracle Cloud Security List (VM-level iptables alone is not enough)."
