# Vöðvar Z-Anatomy flokkaðir í vöðvahópa Æfingabókarinnar (chest, back, shoulders, arms, legs, glutes, core).
# Fyrsta regla sem passar ræður. None = sýnt í grunnlit (höfuð, háls, hendur, fætur o.fl.).
SKIP = ['fascia', 'bursa', 'sheath', 'retinacul', 'septum', 'aponeurosis', 'ligament', 'tendinous', 'tendon', 'arch', 'ring',
        'fibrous', 'pharyn', 'laryn', 'arytenoid', 'crico', 'thyro', 'tongue', 'glossus', 'palat', 'rectus muscle', 'oblique muscle.',
        'levator palpebrae', 'tarsus', 'sphincter', 'coccygeus', 'iliococcygeus', 'pubococcygeus', 'puborectalis', 'perine', 'diaphragm',
        'intercostal', 'subcostal', 'transversus thoracis', 'levatores', 'intertransvers', 'interspinales', 'rotatores', 'multifidus',
        'semispinalis', 'psoas', 'iliacus', 'quadratus lumborum', 'piriformis', 'gemellus', 'obturator', 'quadratus femoris', 'popliteus',
        'cremaster', 'tract', 'platysma', 'linea alba', 'muscular system', 'extensor digitorum brevis', 'extensor hallucis brevis', 'subtendinous']
RULES = [
  ('shoulders', ['deltoid']),
  ('chest', ['pectoralis', 'serratus anterior', 'subclavius']),
  ('back', ['trapezius', 'latissimus', 'rhomboid', 'teres major', 'teres minor', 'infraspinatus', 'supraspinatus', 'subscapularis', 'iliocostalis',
            'longissimus thoracis', 'spinalis', 'serratus posterior', 'levator scapulae', 'erector']),
  ('core', ['rectus abdominis', 'abdominal oblique', 'transversus abdominis', 'pyramidalis']),
  ('glutes', ['gluteus', 'biceps femoris', 'semitendinosus', 'semimembranosus']),
  ('legs', ['rectus femoris', 'vastus', 'sartorius', 'adductor longus', 'adductor brevis', 'adductor magnus', 'adductor minimus', 'gracilis',
            'pectineus', 'tensor fasciae', 'gastrocnemius', 'soleus', 'plantaris', 'tibialis', 'fibularis', 'extensor digitorum longus',
            'extensor hallucis longus', 'flexor digitorum longus', 'flexor hallucis longus']),
  ('arms', ['biceps brachii', 'brachialis', 'triceps', 'brachioradialis', 'anconeus', 'coracobrachialis', 'carpi', 'palmaris longus',
            'pronator teres', 'extensor digitorum', 'flexor digitorum superficialis', 'flexor digitorum profundus', 'abductor pollicis longus',
            'extensor pollicis', 'extensor digiti minimi', 'extensor indicis', 'flexor pollicis longus', 'supinator', 'pronator quadratus']),
]
def group_of(name):
    n = name.lower()
    for g, keys in RULES:
        if any(k in n for k in keys): return g
    return None
def skip(name):
    n = name.lower()
    return any(k in n for k in SKIP)
