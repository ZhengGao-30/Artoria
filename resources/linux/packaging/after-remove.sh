#!/bin/bash
# Remove only our install-owned symlink; preserve any unrelated command of the same name.
set -e

# RPM passes an instance count; dpkg passes the package lifecycle action.
case "${1-}" in
  0 | remove | purge) ;;
  *) exit 0 ;;
esac

# electron-builder fills in this package's executable and install folder (orca-ide and Orca upstream).
name='${executable}'
link="/usr/bin/$name"

if [ -L "$link" ]; then
  target="$(readlink "$link" || true)"
  case "$target" in
    '/opt/${sanitizedProductName}'/*)
      rm -f "$link"
      ;;
    /opt/orca-ide/* | /opt/orca/*)
      # Only upstream ever installed here; a fork leaves these links to the real Orca.
      if [ "$name" = orca-ide ]; then
        rm -f "$link"
      fi
      ;;
  esac
fi

exit 0
