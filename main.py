from typing import Optional
from fastapi import FastAPI, Body, Path, Query, Request, Response, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from fastapi.security import HTTPBearer
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel, Field
from user_jwt import createToken, validateToken
from bd.database import Session, engine, Base
from models.movie import Movie as ModelMovie

app = FastAPI(
    title="Aprendiendo FastAPI",
    description="Una API en los primeros pasos",
    version="0.0.1",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)


class BearerJWT(HTTPBearer):
    async def __call__(self, request: Request):
        auth = await super().__call__(request)
        try:
            data = validateToken(auth.credentials)
        except Exception:
            raise HTTPException(status_code=401, detail='Token inválido o expirado')
        if data.get('email') != 'briandevita16@gmail.com':
            raise HTTPException(status_code=403, detail='Credenciales incorrectas')


class User(BaseModel):
    email: str
    password: str


class Movie(BaseModel):
    id: Optional[int] = None
    title: str = Field(default='Titulo de la película', min_length=5, max_length=60)
    overview: str = Field(default='Descripción de la película', min_length=15, max_length=100)
    year: int = Field(default=2023)
    rating: float = Field(ge=1.0, le=10.0)
    category: str = Field(default='Categoría de la película', min_length=3, max_length=50)


@app.post('/login', tags=['authentication'])
def login(user: User):
    if user.email == 'briandevita16@gmail.com' and user.password == '123':
        token: str = createToken(user.dict())
        return JSONResponse(content=token)
    raise HTTPException(status_code=401, detail='Credenciales incorrectas')


@app.get('/', tags=['Inicio'])
def read_root():
    return HTMLResponse(
        '<h2>API Películas con FastAPI</h2>'
        '<p>Documentación interactiva disponible en <a href="/docs">/docs</a>.</p>'
    )


@app.get('/portal')
async def get_portal(teleport: bool = False) -> Response:
    if teleport:
        return RedirectResponse(url="https://www.youtube.com/watch?v=dQw4w9WgXcQ")
    return JSONResponse(content={"message": "Here's your interdimensional portal."})


@app.get('/movies', tags=['Movies'], dependencies=[Depends(BearerJWT())])
def get_movies():
    db = Session()
    try:
        data = db.query(ModelMovie).all()
        return JSONResponse(content=jsonable_encoder(data))
    finally:
        db.close()


@app.get('/movies/{id}', tags=['Movies'], status_code=200)
def get_movie(id: int = Path(ge=1, le=100)):
    db = Session()
    try:
        data = db.query(ModelMovie).filter(ModelMovie.id == id).first()
        if not data:
            return JSONResponse(status_code=404, content={'message': 'Recurso no encontrado'})
        return JSONResponse(status_code=200, content=jsonable_encoder(data))
    finally:
        db.close()


@app.get('/movies/', tags=['Movies'])
def get_movies_by_category(category: str = Query(min_length=3, max_length=50)):
    db = Session()
    try:
        term = category.strip()
        data = db.query(ModelMovie).filter(ModelMovie.category.ilike(f'%{term}%')).all()
        if not data:
            return JSONResponse(status_code=404, content={'message': 'Recurso no encontrado'})
        return JSONResponse(status_code=200, content=jsonable_encoder(data))
    finally:
        db.close()


@app.post('/movies', tags=['Movies'], status_code=201)
def create_movie(movie: Movie):
    db = Session()
    try:
        new_movie = ModelMovie(**movie.dict(exclude_none=True))
        db.add(new_movie)
        db.commit()
        db.refresh(new_movie)
        return JSONResponse(
            status_code=201,
            content={'message': 'Se ha cargado una nueva película', 'movie': jsonable_encoder(new_movie)}
        )
    finally:
        db.close()


@app.put('/movies/{id}', tags=['Movies'], status_code=200)
def update_movie(id: int, movie: Movie):
    db = Session()
    try:
        data = db.query(ModelMovie).filter(ModelMovie.id == id).first()
        if not data:
            return JSONResponse(status_code=404, content={'message': 'No se encontró el recurso'})
        data.title = movie.title
        data.overview = movie.overview
        data.year = movie.year
        data.rating = movie.rating
        data.category = movie.category
        db.commit()
        return JSONResponse(content={'message': 'Se ha modificado la película'})
    finally:
        db.close()


@app.delete('/movies/{id}', tags=['Movies'], status_code=200)
def delete_movie(id: int):
    db = Session()
    try:
        data = db.query(ModelMovie).filter(ModelMovie.id == id).first()
        if not data:
            return JSONResponse(status_code=404, content={'message': 'No se encontró el recurso'})
        db.delete(data)
        db.commit()
        return JSONResponse(content={'message': 'Se ha eliminado la película'})
    finally:
        db.close()
