"""Latest Wi-Fi LAN address reported by each device (in-memory, per process)."""

DEVICE_LOCAL_IPS: dict[str, str] = {}


def set_local_ip(device_id: str, ip: str | None) -> None:
    if ip:
        DEVICE_LOCAL_IPS[device_id] = ip
    else:
        DEVICE_LOCAL_IPS.pop(device_id, None)


def get_local_ip(device_id: str) -> str | None:
    return DEVICE_LOCAL_IPS.get(device_id)
