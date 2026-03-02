import zipfile, sys
z = zipfile.ZipFile('/mnt/d/IISC/69a31bdeb11c3_open_hack_2026_package/ccpa-compliance-submission.zip')
names = sorted(z.namelist())
for n in names:
    print(n)
print(f'\nTotal: {len(names)} files')
