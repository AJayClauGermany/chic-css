module Main exposing (main)

import Browser
import Html exposing (Html, a, article, button, details, div, footer, h1, h2, header, main_, p, section, small, summary, text)
import Html.Attributes exposing (attribute, href, id)
import Html.Events exposing (onClick)


type Msg
    = Increment
    | Reset


main : Program () Int Msg
main =
    Browser.sandbox { init = 0, update = update, view = view }


update : Msg -> Int -> Int
update msg count =
    case msg of
        Increment ->
            count + 1

        Reset ->
            0


view : Int -> Html Msg
view count =
    div []
        [ header []
            [ a [ href "#" ] [ text "Chic CSS" ]
            , small [] [ text "A work in progress / 001" ]
            ]
        , main_ []
            [ small [] [ text "LESS MACHINERY. MORE EXPRESSION." ]
            , h1 [] [ text "Let the browser do its thing." ]
            , p [] [ text "Semantic HTML. Expressive CSS. A little Elm where it matters. This is a small starting point for a more considered web." ]
            , section [ attribute "aria-label" "The playground" ]
                [ article []
                    [ small [] [ text "01 / INTERACTION" ]
                    , h2 [] [ text "A little state" ]
                    , p [] [ text "Elm handles the interaction. CSS handles the rest." ]
                    , p [ id "count", attribute "role" "status" ]
                        [ text ("Button presses: " ++ String.fromInt count) ]
                    , div []
                        [ button [ onClick Increment ] [ text "Add one" ]
                        , button [ onClick Reset ] [ text "Reset" ]
                        ]
                    ]
                , article []
                    [ small [] [ text "02 / NATIVE BY DEFAULT" ]
                    , h2 [] [ text "Already built in" ]
                    , p [] [ text "Some interactions need no application code at all." ]
                    , details []
                        [ summary [] [ text "Start with the platform" ]
                        , p [] [ text "This disclosure is native HTML. Open src/styles.css to explore the styles, or src/Main.elm to change the page." ]
                        ]
                    ]
                ]
            ]
        , footer []
            [ small [] [ text "Chic CSS / A playground, not a finished framework." ] ]
        ]
