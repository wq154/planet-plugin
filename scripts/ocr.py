#!/usr/bin/env python
"""截图文字识别（离线）。
用法: python ocr.py <图片路径> <输出json路径>
输出: {"ok": true, "elapsed": 6.0, "items": [{"text": "...", "score": 0.99}]}
"""
import json
import sys
import time


def main():
    if len(sys.argv) < 3:
        print(json.dumps({"ok": False, "error": "参数不足"}, ensure_ascii=False))
        return 1

    img, out = sys.argv[1], sys.argv[2]
    try:
        from rapidocr_onnxruntime import RapidOCR
    except Exception as e:
        with open(out, "w", encoding="utf-8") as f:
            json.dump({"ok": False, "error": "未安装 rapidocr_onnxruntime: %s" % e}, f, ensure_ascii=False)
        return 1

    t0 = time.time()
    try:
        engine = RapidOCR()
        res, _ = engine(img)
    except Exception as e:
        with open(out, "w", encoding="utf-8") as f:
            json.dump({"ok": False, "error": "识别失败: %s" % e}, f, ensure_ascii=False)
        return 1

    items = []
    for row in (res or []):
        try:
            items.append({"text": str(row[1]), "score": round(float(row[2]), 3)})
        except Exception:
            continue

    with open(out, "w", encoding="utf-8") as f:
        json.dump({"ok": True, "elapsed": round(time.time() - t0, 1), "items": items}, f, ensure_ascii=False)
    return 0


if __name__ == "__main__":
    sys.exit(main())
