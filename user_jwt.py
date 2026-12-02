import os
import jwt

JWT_SECRET = os.environ.get('JWT_SECRET', 'misecret')


def createToken(data: dict):
    token: str = jwt.encode(payload=data, key=JWT_SECRET, algorithm='HS256')
    return token


def validateToken(token: str) -> dict:
    data: dict = jwt.decode(token, key=JWT_SECRET, algorithms=['HS256'])
    return data
